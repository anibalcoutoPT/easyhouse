import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { formatEur, parseEurToCents, type InvoiceReading } from "@easyhouse/shared";
import type { MessageKey } from "@easyhouse/i18n";
import { useI18n } from "@/lib/i18n";
import { useLoad } from "@/lib/live";
import { apiFetch } from "@/lib/api";
import { takePhoto, uploadFile, uniqueName, type PickedFile } from "@/lib/upload";
import { createExpense, errKey, myWorks, type MyWork } from "@/lib/data/site";
import { Sheet } from "@/components/Sheet";
import { Select } from "@/components/Select";
import { BigButton } from "@/components/site/BigButton";
import { ChapterAlert, MoneyStats, ProNotice, WorkChips, WorkStatus } from "@/components/site/bits";
import { Button, Card, Empty, Field, H1, Item, List, Loading, Note, Panel, Row, Screen, T, useToast } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { useColors } from "@/lib/theme";
import { useCatalog } from "@/lib/catalog";

// /construir/construtor/gestao — Construtor em obra (ecrã 2): Recebido, Gasto, Falta receber + semáforo;
// ação principal "Registar despesa" (foto → leitura com o Claude, se houver chave e Pro → confirmar; sem chave:
// total, fornecedor e capítulo). O resto em "Mais": Hoje na obra, Trabalho a mais, A minha equipa.

export default function BuilderWork() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ obra?: string }>();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(myWorks, []);
  const [expense, setExpense] = useState(false);
  const c = useColors();
  if (loading || error) return <Loading error={error} onRetry={reload} />;
  const works = (data ?? []).filter((w) => w.active);
  const w = works.find((x) => x.work_id === params.obra) ?? works[0];
  if (!w) return <Screen><Empty icon="build" title={t("site.noWorks.title")} body={t("site.noWorks.body")} /></Screen>;
  const go = (path: string) => router.push(`/construir/construtor/${path}?obra=${w.work_id}` as Href);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <WorkChips works={works} current={w.work_id} onChange={(id) => router.setParams({ obra: id })} />
      <View>
        <Note>{t(w.kind === "external" ? "site.kind.external" : "site.kind.easyhouse")}{w.municipality ? ` · ${w.municipality}` : ""}</Note>
        <H1>{w.title}</H1>
        <WorkStatus w={w} />
      </View>
      <MoneyStats w={w} />
      <ChapterAlert w={w} />
      {!w.writable && <ProNotice messageKey="plan.notice.readOnlyWork" />}

      <BigButton testID="register-expense" label={t("site.expense.cta")} icon="euro" tone="primary" onPress={() => setExpense(true)} disabled={!w.writable} />

      <Card onPress={() => go("hoje")}>
        <Row style={{ justifyContent: "space-between" }}>
          <Row><Icon name="cal" color={c.ink} /><T weight="bold" size={17}>{t("site.today.title")}</T></Row>
          {w.open_entries > 0 && <T tone="warn" weight="bold">{t("site.today.open", { n: w.open_entries })}</T>}
        </Row>
        {w.today_task ? <Note>{t("site.today.task")}: {w.today_task}</Note> : null}
      </Card>

      <Panel title={t("site.more")}>
        <List>
          {w.kind === "easyhouse" && (
            <Item onPress={() => go("extra")}>
              <Row style={{ justifyContent: "space-between" }}>
                <T weight="semibold">{t("site.extra.title")}</T>
                {w.pending_change_orders > 0 && <T tone="warn">{t("site.extra.pending", { n: w.pending_change_orders })}</T>}
              </Row>
            </Item>
          )}
          <Item onPress={() => router.push("/construir/construtor/equipa" as Href)}><T weight="semibold">{t("site.crew.title")}</T></Item>
          <Item last onPress={() => router.push("/construir/construtor/plano" as Href)}><T weight="semibold">{t("tab.build.builder.plano")}</T></Item>
        </List>
      </Panel>

      {expense && <ExpenseSheet work={w} onClose={() => setExpense(false)} onSaved={reload} />}
    </Screen>
  );
}

type Step = "photo" | "reading" | "form";

/** Registar despesa: foto → (com chave) leitura automática → confirmar ou corrigir; sem chave: formulário curto. */
function ExpenseSheet({ work, onClose, onSaved }: { work: MyWork; onClose: () => void; onSaved: () => void }) {
  const { t, locale } = useI18n();
  const cat = useCatalog();
  const toast = useToast();
  const [step, setStep] = useState<Step>("photo");
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [read, setRead] = useState<InvoiceReading | null>(null);
  const [total, setTotal] = useState("");
  const [supplier, setSupplier] = useState("");
  const [nif, setNif] = useState("");
  const [date, setDate] = useState("");
  const [net, setNet] = useState("");
  const [vat, setVat] = useState("");
  const [chapter, setChapter] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<MessageKey | null>(null);

  const toEur = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", locale === "en" ? "." : ","));

  const shoot = async () => {
    const r = await takePhoto();
    if (!r.ok) {
      if (r.reason === "permission") setErr(t("crew.err.camera"));
      return;
    }
    setPhoto(r.file);
    setStep("reading");
    const p = `${work.work_id}/${uniqueName("jpg")}`;
    const upErr = await uploadFile("faturas-obra", p, r.file);
    if (upErr) {
      setErr(t("site.expense.uploadFailed"));
      setStep("form");
      return;
    }
    setPath(p);
    const res = await apiFetch<{ reading: InvoiceReading | null; mode: "ai" | "manual"; reason?: string }>("/api/obra/ler-fatura", {
      body: { workId: work.work_id, path: p },
    });
    if (res.ok && res.data.reading) {
      const v = res.data.reading;
      setRead(v);
      setTotal(toEur(v.total_cents));
      setSupplier(v.supplier ?? "");
      setNif(v.supplier_nif ?? "");
      setDate(v.date ?? "");
      setNet(toEur(v.net_cents));
      setVat(toEur(v.vat_cents));
      setChapter(v.chapter_key ?? "");
      setNote("site.expense.readOk");
    } else {
      setNote(res.ok && res.data.reason === "pro" ? "site.expense.readPro" : "site.expense.readManual");
    }
    setStep("form");
  };

  const save = async () => {
    const totalCents = parseEurToCents(total);
    if (!totalCents) return setErr(t("site.err.value"));
    if (!chapter) return setErr(t("site.expense.chooseChapter"));
    const netCents = net ? parseEurToCents(net) : null;
    const vatCents = vat ? parseEurToCents(vat) : null;
    const coherent = netCents != null && vatCents != null && netCents + vatCents === totalCents;
    setBusy(true);
    try {
      await createExpense({
        workId: work.work_id, chapterKey: chapter, kind: "material", supplier: supplier.trim() || null,
        supplierNif: /^\d{9}$/.test(nif) ? nif : null, spentOn: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
        netCents: coherent ? netCents : null, vatCents: coherent ? vatCents : null, totalCents,
        receiptPath: path, source: read ? "photo" : "manual",
      });
      toast(t("site.expense.saved", { total: formatEur(totalCents, locale) }));
      onSaved();
      onClose();
    } catch (e) {
      setErr(t(errKey(e) as MessageKey));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={t("site.expense.cta")}>
      {step === "photo" && (
        <>
          <BigButton label={t("site.expense.photo")} icon="camera" tone="primary" onPress={shoot} />
          <Button variant="ghost" label={t("site.expense.noPhoto")} onPress={() => setStep("form")} />
        </>
      )}
      {step === "reading" && (
        <View style={{ gap: 10, alignItems: "center", paddingVertical: 20 }}>
          <Loading />
          <T>{t("site.expense.reading")}</T>
        </View>
      )}
      {step === "form" && (
        <>
          {photo && <Image source={{ uri: photo.uri }} style={s.photo} accessibilityLabel={t("site.expense.photoTaken")} />}
          {note && <Note tone={note === "site.expense.readOk" ? "eco" : "mut"}>{t(note)}</Note>}
          <Field testID="expense-total" label={t("site.expense.total")} value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="0,00" />
          <Field label={t("site.expense.supplier")} value={supplier} onChangeText={setSupplier} maxLength={120} />
          <Select label={t("site.expense.chapter")} value={chapter} onChange={setChapter}
            options={cat.keys("quote_chapters").map((k) => ({ value: k, label: cat.label("quote_chapters", k) }))} />
          {read && (
            <>
              <Field label={t("site.expense.nif")} value={nif} onChangeText={(v) => setNif(v.replace(/\D/g, "").slice(0, 9))} keyboardType="number-pad" />
              <Field label={t("site.expense.date")} value={date} onChangeText={setDate} placeholder="2026-12-08" />
              <Row style={{ flexWrap: "nowrap" }}>
                <View style={{ flex: 1 }}><Field label={t("site.expense.net")} value={net} onChangeText={setNet} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Field label={t("site.expense.vat")} value={vat} onChangeText={setVat} keyboardType="decimal-pad" /></View>
              </Row>
            </>
          )}
          {err && <T tone="bad" weight="semibold">{err}</T>}
          <BigButton testID="expense-save" label={t("site.expense.save")} icon="check" tone="primary" onPress={save} disabled={busy} />
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 12 },
});
