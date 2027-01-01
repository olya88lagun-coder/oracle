import Link from "next/link";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import styles from "./EclipseLink.module.css";

export function EclipseLink({ placement }: { placement: "catalog" | "observatory" | "intro" }) {
  return (
    <Link className={`${styles.link} ${styles[placement]}`} href={ECLIPSE_PATH} prefetch={false}>
      <span>Затмения 2027{placement === "intro" && " · В какой дом они попадают?"}</span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
