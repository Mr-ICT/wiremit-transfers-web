"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Send,
  Wallet,
} from "lucide-react";

import { logoutAction } from "@/features/auth";
import { Logo } from "@/shared/components/logo";
import { MoneyText } from "@/shared/components/money-text";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Separator } from "@/shared/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/shared/ui/sidebar";
import { Toaster } from "@/shared/ui/sonner";
import { TooltipProvider } from "@/shared/ui/tooltip";
import type { Customer } from "@/shared/types/api";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  return `${local[0]}***@${domain}`;
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/send", label: "Send money", icon: Send },
  { href: "/transfers", label: "Transfers", icon: ArrowLeftRight },
  { href: "/statement", label: "Statement", icon: ReceiptText },
];

type AppShellProps = {
  customer: Customer;
  balance: string;
  children: React.ReactNode;
};

export function AppShell({ customer, balance, children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <TooltipProvider>
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="p-4">
          <Logo size={28} />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV_ITEMS.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.label}
                      >
                        <Link href={item.href} prefetch={false}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center gap-2 rounded-md p-2 text-left text-sm hover:bg-sidebar-accent">
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs">
                    {initials(customer.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                  <p className="truncate font-medium text-sm">{customer.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {maskEmail(customer.email)}
                  </p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-48">
              <DropdownMenuItem
                onClick={() => logoutAction()}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="size-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        {/* Top bar */}
        <header className="flex h-12 items-center gap-2 border-b border-border px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-sm">
              <Wallet className="size-4 text-muted-foreground" />
              <MoneyText amount={balance} className="text-sm" />
            </span>
            {pathname !== "/send" && (
              <Button asChild size="sm">
                <Link href="/send" prefetch={false}>
                  <Send className="size-4" />
                  <span className="hidden sm:inline">Send money</span>
                </Link>
              </Button>
            )}
          </div>
        </header>

        {/* Page content */}
        <div className="flex-1 p-4 md:p-6 max-w-5xl">
          {children}
        </div>
      </SidebarInset>

      <Toaster position="bottom-right" />
    </SidebarProvider>
    </TooltipProvider>
  );
}
