"use client";
import { useState } from "react";
import { Avatar } from "@/components/ui/Form";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useT } from "@/lib/i18n-client";
import { signOut } from "@/app/login/actions";

// #uchip do protótipo: iniciais, nome e papel atual; abre o painel da conta com "Sair".
// Em local/staging o painel chama-se "Trocar de utilizador" (volta ao login com as contas de demonstração).
export function UserMenu({ name, email, subtitle, demo }: { name: string; email: string; subtitle: string; demo: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="uchip" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Avatar name={name} small />
        <span className="un">
          <b>{name}</b>
          <small>{subtitle}</small>
        </span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} closeLabel={t("common.close")} labelledBy="umenu-t">
        <h1 id="umenu-t">{demo ? t("shell.switchUser") : name}</h1>
        <p className="sub">
          {t("shell.signedAs", { name })} <span className="meta">{email}</span>
        </p>
        <form action={signOut} className="row">
          <Button type="submit" variant="ghost" icon="out">
            {t("nav.logout")}
          </Button>
        </form>
      </Modal>
    </>
  );
}
