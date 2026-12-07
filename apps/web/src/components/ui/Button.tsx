import Link from "next/link";
import type { IconName } from "@easyhouse/shared";
import { Icon } from "./Icon";

// .btn do protótipo: primário na cor da área (--acc), ghost (contorno), eco (verde), tb (botão de barra).
export type ButtonVariant = "primary" | "ghost" | "eco" | "bar";

const CLS: Record<ButtonVariant, string> = { primary: "btn", ghost: "btn ghost", eco: "btn eco", bar: "tb" };

type Common = { variant?: ButtonVariant; icon?: IconName; className?: string; children: React.ReactNode };
type AsButton = Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink = Common & { href: string; prefetch?: boolean; "aria-current"?: React.AriaAttributes["aria-current"] };

export function Button(props: AsButton | AsLink) {
  const { variant = "primary", icon, className, children } = props;
  const cls = [CLS[variant], className].filter(Boolean).join(" ");
  const inner = (
    <>
      {icon && <Icon name={icon} size={variant === "bar" ? "sm" : undefined} />}
      {children}
    </>
  );
  if (props.href !== undefined) {
    const { href, prefetch } = props as AsLink;
    return (
      <Link href={href} prefetch={prefetch} className={cls} aria-current={(props as AsLink)["aria-current"]}>
        {inner}
      </Link>
    );
  }
  const { variant: _v, icon: _i, className: _c, children: _ch, type = "button", ...rest } = props as AsButton;
  void _v; void _i; void _c; void _ch;
  return (
    <button type={type} className={cls} {...rest}>
      {inner}
    </button>
  );
}
