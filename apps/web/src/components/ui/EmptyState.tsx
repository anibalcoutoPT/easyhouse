import type { IconName } from "@easyhouse/shared";
import { Icon } from "./Icon";

// .noacc + .lockbig do protótipo: ícone grande num círculo, título, texto e ações ao centro.
export function EmptyState({ icon = "lock", title, body, children, level = 1 }: {
  icon?: IconName;
  title: React.ReactNode;
  body?: React.ReactNode;
  children?: React.ReactNode;
  /** Nível do título (2 quando a página já tem um h1). */
  level?: 1 | 2;
}) {
  return (
    <div className="noacc">
      <div className="lockbig">
        <Icon name={icon} size="xl" />
      </div>
      {level === 1 ? <h1>{title}</h1> : <h2>{title}</h2>}
      {body && <p className="sub">{body}</p>}
      {children}
    </div>
  );
}
