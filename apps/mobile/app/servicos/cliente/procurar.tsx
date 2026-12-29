import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n";
import { useCatalog } from "@/lib/catalog";
import { useMe } from "@/lib/session";
import { useLoad } from "@/lib/live";
import { useColors } from "@/lib/theme";
import { getServicesCatalog, getFees, listProfessionalCards, type ProfessionalCard } from "@/lib/data/services";
import { RoomsSvg, type RoomId } from "@/components/drawings/RoomsSvg";
import { Select } from "@/components/Select";
import { ProCard } from "@/components/services/ProCard";
import { ProSheet } from "@/components/services/ProSheet";
import { CategoryIcon } from "@/components/services/bits";
import { Button, Check, Chip, H1, Loading, Note, Panel, Row, Screen, T } from "@/components/ui";

// /servicos/cliente/procurar — V.serv_cliente_procurar (SearchView da web):
// casa em corte → problemas da divisão → profissão → profissionais ordenáveis → perfil e marcação.
type Order = "rating" | "price" | "response";
const ORDER: Record<Order, (a: ProfessionalCard, b: ProfessionalCard) => number> = {
  rating: (a, b) => b.rating - a.rating,
  price: (a, b) => a.hourly_rate_cents - b.hourly_rate_cents,
  response: (a, b) => (a.response_minutes ?? 9999) - (b.response_minutes ?? 9999),
};

export default function Search() {
  const { t } = useI18n();
  const c = useColors();
  const me = useMe();
  const router = useRouter();
  const cat = useCatalog();
  // ?cat=<categoria> (link dos cartões das categorias)
  const { cat: catParam } = useLocalSearchParams<{ cat?: string }>();
  const { data, loading, error, reload, refresh, refreshing } = useLoad(async () => {
    const [catalog, pros, fees, { data: profile }] = await Promise.all([
      getServicesCatalog(), listProfessionalCards(), getFees(),
      supabase.from("profiles").select("district").eq("id", me.userId ?? "").maybeSingle(),
    ]);
    return { catalog, pros, fees, district: (profile?.district as string | null) ?? null };
  }, [me.userId]);

  const [room, setRoom] = useState<RoomId | null>(null);
  const [problem, setProblem] = useState("");
  // Vindo de Manutenção (Marcar agora): já filtrado pela profissão. Na primeira abertura o estado inicial
  // já vem de `catParam`; se `catParam` mudar com o ecrã aberto, ajusta-se durante o render (sem efeito).
  const [category, setCategory] = useState(catParam ?? "");
  const [prevCat, setPrevCat] = useState(catParam);
  if (catParam !== prevCat) {
    setPrevCat(catParam);
    if (catParam) {
      setCategory(catParam);
      setProblem("");
    }
  }
  const [district, setDistrict] = useState<string | null>(null);
  const [order, setOrder] = useState<Order>("rating");
  const [today, setToday] = useState(false);
  const [open, setOpen] = useState<ProfessionalCard | null>(null);

  const pros = useMemo(() => data?.pros ?? [], [data]);
  const districts = useMemo(() => [...new Set(pros.map((p) => p.district))].sort(), [pros]);
  const dist = district ?? (data?.district && districts.includes(data.district) ? data.district : "all");
  const list = useMemo(() => pros
    .filter((p) => p.status === "active" && (!category || p.category_key === category) && (dist === "all" || p.district === dist) && (!today || p.availableToday))
    .sort(ORDER[order]), [pros, category, dist, order, today]);

  if (loading || error || !data) return <Loading error={error} onRetry={reload} />;
  const { catalog } = data;
  const firstName = me.name.split(" ")[0] ?? "";
  const prefill = problem ? `${cat.label("room_problems", problem)}${room ? ` (${t(`room.${room}`).toLowerCase()})` : ""}. ` : "";

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Note tone="acc">{t("services.hello", { name: firstName })}</Note>
      <H1>{room ? t(`services.roomQuestion.${room}`) : t("services.whereProblem")}</H1>
      <View style={{ backgroundColor: c.pan, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: c.line }}>
        <RoomsSvg selected={room} onSelect={(r) => { setRoom(r); setProblem(""); }} />
        <Note style={{ textAlign: "center" }}>{t("services.tapRoom")}</Note>
      </View>

      {room ? (
        <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 10, overflow: "hidden" }} accessibilityLabel={t("services.problemsAria")}>
          {catalog.problems.filter((p) => p.room_key === room).map((p, i, arr) => {
            const on = problem === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => { setProblem(p.key); setCategory(p.category_key); setToday(false); }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 12, minHeight: 54, backgroundColor: on ? c.acct : c.bg, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderColor: c.line }}
              >
                <CategoryIcon category={p.category_key} />
                <View style={{ flex: 1 }}>
                  <T weight="bold">{cat.label("room_problems", p.key)}</T>
                  <Note>{cat.label("service_categories", p.category_key)}</Note>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <>
          <T tone="mut">{t("services.searchIntro")}</T>
          <Row>
            <Button icon="alert" label={t("services.isUrgent")} onPress={() => router.navigate("/servicos/cliente/urgencia")} />
            <Button variant="ghost" label={t("tab.services.client.orcamentos")} onPress={() => router.navigate("/servicos/cliente/orcamentos")} />
          </Row>
        </>
      )}

      <Row gap={6} style={{ marginTop: 4 }}>
        {catalog.categories.map((k) => (
          <Chip key={k} label={cat.label("service_categories", k)} selected={category === k} onPress={() => { setCategory(category === k ? "" : k); setProblem(""); }} />
        ))}
      </Row>

      <Panel tint>
        <Select label={t("services.district")} value={dist} onChange={setDistrict}
          options={[{ value: "all", label: t("services.allDistricts") }, ...districts.map((d) => ({ value: d, label: d }))]} />
        <Select<Order> label={t("services.sort")} value={order} onChange={setOrder} options={[
          { value: "rating", label: t("services.sort.rating") },
          { value: "price", label: t("services.sort.price") },
          { value: "response", label: t("services.sort.response") },
        ]} />
        <Check label={t("services.availableToday")} checked={today} onChange={setToday} />
        {category ? <Button small variant="ghost" label={t("services.allProfessions")} onPress={() => { setCategory(""); setProblem(""); }} style={{ alignSelf: "flex-start" }} /> : null}
      </Panel>

      <T tone="mut" size={14} >
        {problem ? `${t("services.for")} ${cat.label("room_problems", problem)} · ` : ""}
        {t(list.length === 1 ? "services.count.one" : "services.count.other", { n: list.length })}
      </T>
      {list.map((p) => <ProCard key={p.id} pro={p} onOpen={() => setOpen(p)} />)}
      {!list.length && <Note>{t("services.noneFound")}</Note>}

      {open && <ProSheet pro={open} feePct={data.fees.servicesClientFeePct} prefill={prefill} onClose={() => setOpen(null)} />}
    </Screen>
  );
}
