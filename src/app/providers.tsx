import { connection } from "next/server";
import type { PropsWithChildren } from "react";
import { ClientProviders } from "./client-providers";

export async function AppProviders({ children }: PropsWithChildren) {
  await connection();
  return <ClientProviders>{children}</ClientProviders>;
}
