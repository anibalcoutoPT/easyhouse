"use client";
import { useState } from "react";
import { SUPPORT_LINE } from "@easyhouse/shared";
import { Modal } from "@/components/ui/Modal";
import { Panel } from "@/components/ui/Form";
import { useT } from "@/lib/i18n-client";

// .fab "Precisa de ajuda?" do protótipo → linha de apoio, todos os dias das 8h às 22h.
// (O pedido "Peçam-me para ligar" chega com os casos de apoio, na fase do backoffice.)
export function HelpButton() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="fab" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t("shell.help")}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} closeLabel={t("common.close")} labelledBy="help-t">
        <h1 id="help-t">{t("help.title")}</h1>
        <p className="sub">{t("help.body", { from: SUPPORT_LINE.fromHour, to: SUPPORT_LINE.toHour })}</p>
        <Panel>
          <b>{t("help.line")}</b>
          <div className="big" style={{ fontSize: 30, marginTop: 6 }}>
            <a href={`tel:${SUPPORT_LINE.phone.replace(/\s/g, "")}`} style={{ color: "inherit", textDecoration: "none" }}>
              {SUPPORT_LINE.phone}
            </a>
          </div>
        </Panel>
      </Modal>
    </>
  );
}
