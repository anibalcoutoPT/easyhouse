"use client";
import { useState } from "react";
import { HouseSvg } from "@/components/drawings/HouseSvg";
import { RoomsSvg, type RoomId } from "@/components/drawings/RoomsSvg";
import { Logo } from "@/components/drawings/Logo";
import { Button } from "@/components/ui/Button";
import { Card, CardGrid, KeyValues } from "@/components/ui/Card";
import { Chip, ChipGroup } from "@/components/ui/Chip";
import { Hero } from "@/components/ui/Hero";
import { Badge, Badges } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Stats } from "@/components/ui/Stat";
import { Table, Td } from "@/components/ui/Table";
import { List, ListItem } from "@/components/ui/List";
import { EmptyState } from "@/components/ui/EmptyState";
import { Note } from "@/components/ui/Note";
import { Panel } from "@/components/ui/Form";
import { useT } from "@/lib/i18n-client";

// Mostruário dos componentes numa área (cor via [data-area]). Só para /ui.
export function Gallery({ area, houseLabel, doneLabel }: { area: "build" | "services"; houseLabel: string; doneLabel: string }) {
  const t = useT();
  const toast = useToast();
  const [room, setRoom] = useState<RoomId | null>("kitchen");
  const [chip, setChip] = useState(0);
  const [open, setOpen] = useState(false);
  const statuses = ["pending", "info", "approved", "rejected"] as const;

  return (
    <section data-area={area} style={{ borderTop: "1px solid var(--line)", paddingTop: 24, marginTop: 24 }}>
      <div className="row" style={{ marginBottom: 16 }}>
        <Logo />
        <h2 style={{ margin: 0 }}>{t(`area.${area}`)}</h2>
      </div>

      {area === "build" ? (
        <Hero
          kicker={t("tab.build.family.inicio")}
          title={t("login.lead")}
          sub={t("home.build.body")}
          picture={<HouseSvg done={3} label={houseLabel} />}
          pct={{ value: "43%", label: t("house.built") }}
        >
          <div className="row">
            <Button icon="chat">{t("tab.build.family.mediadora")}</Button>
            <Button variant="ghost">{t("tab.build.family.obra")}</Button>
          </div>
        </Hero>
      ) : (
        <Hero
          variant="services"
          kicker={t("tab.services.client.procurar")}
          title={t("home.services.title")}
          sub={t("rooms.aria")}
          picture={<RoomsSvg selected={room} onSelect={setRoom} />}
        >
          <p className="meta">{room ? t(`room.${room}`) : ""}</p>
        </Hero>
      )}

      <Stats items={statuses.map((s, i) => ({ value: i * 3 + 1, label: t(s === "approved" ? "reg.tl.active" : `status.title.${s}`) }))} />

      <ChipGroup label={t("area.switch")}>
        {statuses.map((s, i) => (
          <Chip key={s} pressed={chip === i} onClick={() => setChip(i)}>
            {t(`tab.${area}.admin.novas-contas`)} ({i})
          </Chip>
        ))}
      </ChipGroup>

      <div className="row" style={{ marginBottom: 16 }}>
        <Button onClick={() => toast(t("noaccess.requested"))}>{t("noaccess.request")}</Button>
        <Button variant="ghost" onClick={() => setOpen(true)}>{t("help.title")}</Button>
        <Button variant="eco" icon="leaf">ECO</Button>
        <Button disabled>{t("reg.submitting")}</Button>
        <Button variant="bar" icon="back">{t("reg.changeType")}</Button>
      </div>

      <CardGrid>
        <Card title={t("demo.paulo")} meta={t("demo.sofia")}>
          <Badges>
            <Badge tone="verified">{t("status.sent")}</Badge>
            <Badge tone="eco">ECO</Badge>
            <Badge tone="guarantee">{t("reg.type.family.sla")}</Badge>
            <Badge tone="warn">{t("status.missing")}</Badge>
            <Badge tone="bad">{t("reg.tl.rejected")}</Badge>
          </Badges>
          <KeyValues items={[{ label: t("reg.f.years"), value: 12 }, { label: t("reg.f.licenceClass"), value: 5 }, { label: t("reg.f.nif"), value: "514876543" }]} />
        </Card>
        <Panel tint title={t("reg.sent.nextTitle")}>
          <p className="meta">{t("reg.sent.nextBody")}</p>
        </Panel>
      </CardGrid>

      <div style={{ marginTop: 16 }}>
        <List>
          <ListItem title={t("reg.doc.id_document")} meta={t("status.notSent")}>
            <Badge tone="warn">{t("status.missing")}</Badge>
          </ListItem>
          <ListItem title={t("reg.doc.liability_insurance")} meta="apolice-rc-2026.pdf">
            <Badge tone="verified">{t("status.sent")}</Badge>
          </ListItem>
        </List>
      </div>

      <div style={{ marginTop: 16 }}>
        <Table columns={[{ label: t("admin.col.name") }, { label: t("admin.col.email") }, { label: t("reg.f.years"), numeric: true }]}>
          <tr><Td>Rui Almeida</Td><Td>rui@demo.easyhouse.pt</Td><Td numeric>12</Td></tr>
          <tr><Td>Tânia Rocha</Td><Td>tania@demo.easyhouse.pt</Td><Td numeric>8</Td></tr>
        </Table>
      </div>

      <Note>{t("reg.form.docsNote")}</Note>
      <Note tone="error">{t("reg.err.email")}</Note>
      <Note tone="warning">{t("noaccess.wantBuildBody")}</Note>

      <EmptyState title={t("noaccess.title", { area: t(`area.${area}`) })} body={t("noaccess.bodyNone")} level={2}>
        <Button>{t("noaccess.request")}</Button>
      </EmptyState>

      <div className="heroPic" style={{ maxWidth: 420 }}>
        <HouseSvg done={7} label={doneLabel} />
      </div>

      <Modal open={open} onClose={() => setOpen(false)} closeLabel={t("common.close")}>
        <h1>{t("help.title")}</h1>
        <p className="sub">{t("help.body", { from: 8, to: 22 })}</p>
      </Modal>
    </section>
  );
}
