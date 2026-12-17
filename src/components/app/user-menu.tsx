"use client";

import Link from "next/link";
import { CreditCard, ExternalLink, LogOut, Settings, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/misc";
import { getPlan } from "@/lib/plans";
import { useShell } from "./shell-context";

export function UserMenu() {
  const shell = useShell();
  return (
    <>
      {/* Kept outside the menu so it survives the menu closing on select. */}
      <form id="signout-form" action="/auth/signout" method="post" hidden />
      <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-0.5 outline-none hover:ring-2 hover:ring-white/10 focus-visible:ring-2 focus-visible:ring-brand" aria-label="Account menu">
        <Avatar name={shell.user.name} src={shell.user.avatarUrl} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuLabel className="pb-2.5">
          <p className="truncate text-[13.5px] font-medium text-ink">{shell.user.name}</p>
          <p className="truncate text-[12px] text-muted">{shell.user.email}</p>
          <p className="mt-2 inline-flex rounded-full border border-brand/30 bg-brand-soft px-2 py-0.5 text-[11px] text-[#a9c3ff]">{getPlan(shell.tier).name}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/app/settings">
            <UserRound /> Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/app/settings#plan">
            <CreditCard /> Plan and billing
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/app/settings#security">
            <Settings /> Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/" target="_blank">
            <ExternalLink /> DroneFlyers.uk website
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {shell.mode === "live" ? (
          <DropdownMenuItem onSelect={() => (document.getElementById("signout-form") as HTMLFormElement | null)?.requestSubmit()}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/">
              <LogOut /> Leave demo
            </Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
