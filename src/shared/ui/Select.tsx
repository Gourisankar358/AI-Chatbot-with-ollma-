"use client";

import type { SelectHTMLAttributes } from "react";
import styles from "./Select.module.css";

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  size?: "small" | "medium";
  fullWidth?: boolean;
};

export function Select({
  size = "medium",
  fullWidth = false,
  className = "",
  children,
  ...props
}: SelectProps) {
  const classes = [styles.select, styles[size], fullWidth ? styles.fullWidth : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <select className={classes} {...props}>
      {children}
    </select>
  );
}
