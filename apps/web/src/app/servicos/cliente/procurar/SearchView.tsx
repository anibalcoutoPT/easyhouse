"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useT } from "@/lib/i18n-client";
import { RoomsSvg, type RoomId } from "@/components/drawings/RoomsSvg";
import { Icon } from "@/components/ui/Icon";
import { CategoryIcon } from "@/components/services/bits";
import { ProCard } from "@/components/services/ProCard";
import { ProModal } from "@/components/services/ProModal";
import type { Catalog, ProfessionalCard } from "@/lib/services/data";

// V.serv_cliente_procurar: casa em corte → problemas da divisão → profissão → profissionais ordenáveis.
type Order = "rating" | "price" | "response";

const ORDER: Record<Order, (a: ProfessionalCard, b: ProfessionalCard) => number> = {
  rating: (a, b) => b.rating - a.rating,
  price: (a, b) => a.hourly_rate_cents - b.hourly_rate_cents,
  response: (a, b) => (a.response_minutes ?? 9999) - (b.response_minutes ?? 9999),
};

export function SearchView({ firstName, catalog, pros, feePct, userId, initialCategory, initialDistrict }: {
  firstName: string;
  catalog: Catalog;
  pros: ProfessionalCard[];
  feePct: number;
  userId: string;
  initialCategory: string;
  initialDistrict: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [room, setRoom] = useState<RoomId | null>(null);
  const [problem, setProblem] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [district, setDistrict] = useState(initialDistrict);
  const [order, setOrder] = useState<Order>("rating");
  const [today, setToday] = useState(false);
  const [open, setOpen] = useState<ProfessionalCard | null>(null);

  const districts = useMemo(() => [...new Set(pros.map((p) => p.district))].sort(), [pros]);
  const list = useMemo(
    () =>
      pros
        .filter((p) => p.status === "active" && (!category || p.category_key === category) && (district === "all" || p.district === district) && (!today || p.availableToday))
        .sort(ORDER[order]),
    [pros, category, district, order, today],
  );

  const pickRoom = (r: RoomId) => {
    setRoom(r);
    setProblem("");
  };
  const pickProblem = (key: string, cat: string) => {
    setProblem(key);
    setCategory(cat);
    setToday(false);
    document.getElementById("pros")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const pickCategory = (cat: string) => {
    setCategory(cat);
    setProblem("");
  };

  const prefill = problem ? `${t(`problem.${problem}`)}${room ? ` (${t(`room.${room}`).toLowerCase()})` : ""}. ` : "";

  return (
    <>
      <div className="hero serv">
        <div className="heroPic rooms">
          <RoomsSvg selected={room} onSelect={pickRoom} />
          <p className="note" style={{ textAlign: "center" }}>{t("services.tapRoom")}</p>
        </div>
        <div className="heroTx">
          <p className="kick">{t("services.hello", { name: firstName })}</p>
          <h1>{room ? t(`services.roomQuestion.${room}`) : t("services.whereProblem")}</h1>
          {room ? (
            <div className="probs" role="group" aria-label={t("services.problemsAria")}>
              {catalog.problems.filter((p) => p.room_key === room).map((p) => (
                <button key={p.key} type="button" className="prob" aria-pressed={problem === p.key} onClick={() => pickProblem(p.key, p.category_key)}>
                  <CategoryIcon category={p.category_key} />
                  <span>
                    <b>{t(`problem.${p.key}`)}</b>
                    <small>{t(`profession.${p.category_key}`)}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <p className="sub">{t("services.searchIntro")}</p>
              <div className="row">
                <Link className="btn" href="/servicos/cliente/urgencia"><Icon name="alert" /> {t("services.isUrgent")}</Link>
                <Link className="btn ghost" href="/servicos/cliente/orcamentos">{t("tab.services.client.orcamentos")}</Link>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="catrow" role="group" aria-label={t("services.professionsAria")}>
        {catalog.categories.map((c) => (
          <button key={c} type="button" className="cchip" aria-pressed={category === c} onClick={() => pickCategory(c)}>
            <CategoryIcon category={c} />
            {t(`profession.${c}`)}
          </button>
        ))}
      </div>

      <div className="filters" id="pros">
        <label className="f">
          {t("services.district")}
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="all">{t("services.allDistricts")}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="f">
          {t("services.sort")}
          <select value={order} onChange={(e) => setOrder(e.target.value as Order)}>
            <option value="rating">{t("services.sort.rating")}</option>
            <option value="price">{t("services.sort.price")}</option>
            <option value="response">{t("services.sort.response")}</option>
          </select>
        </label>
        <label className="tog">
          <input type="checkbox" checked={today} onChange={(e) => setToday(e.target.checked)} /> {t("services.availableToday")}
        </label>
        {category && (
          <button className="chip" type="button" onClick={() => pickCategory("")}>{t("services.allProfessions")}</button>
        )}
        <span className="meta" style={{ marginLeft: "auto" }} aria-live="polite">
          {problem && <>{t("services.for")} <b>{t(`problem.${problem}`)}</b> · </>}
          {t(list.length === 1 ? "services.count.one" : "services.count.other", { n: list.length })}
        </span>
      </div>

      <div className="grid">
        {list.map((p) => <ProCard key={p.id} pro={p} t={t} locale={locale} onOpen={() => setOpen(p)} />)}
        {!list.length && <p className="meta">{t("services.noneFound")}</p>}
      </div>

      {open && (
        <ProModal pro={open} feePct={feePct} prefill={prefill} userId={userId} onClose={() => setOpen(null)} />
      )}
    </>
  );
}
