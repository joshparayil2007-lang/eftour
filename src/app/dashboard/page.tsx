'use client';

import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import Link from "next/link";
import { useUser } from "@/firebase";

export default function DashboardPage() {
  const { user } = useUser();

  return (
    <div className="container flex items-center justify-center py-12" style={{ minHeight: 'calc(100vh - 14rem)' }}>
      <div className="text-center">
        <h1 className="text-4xl font-bold font-headline tracking-tight mb-4">
          {user?.displayName ? `Hello, ${user.displayName}!` : 'Hello!'}
        </h1>
        <p className="text-xl text-muted-foreground mb-8">
          Ready to start a new competition?
        </p>
        <Button asChild size="lg">
          <Link href="/tournaments/create">
            <PlusCircle className="mr-2 h-5 w-5" /> Create New Tournament
          </Link>
        </Button>
      </div>
    </div>
  );
}
