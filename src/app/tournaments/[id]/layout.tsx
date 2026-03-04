'use client'

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Users, Trophy, GitMerge } from "lucide-react";
import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";

const tournament = { id: "1", name: "Summer Kickoff 2024" }; // Mock data

export default function TournamentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const params = useParams();
  const tournamentId = params.id;

  const getActiveTab = () => {
    if (pathname.endsWith("/players")) return "players";
    if (pathname.endsWith("/bracket")) return "bracket";
    return "overview";
  }

  return (
    <div className="container py-8">
      <div className="mb-6">
        <Button asChild variant="ghost" className="-ml-4">
          <Link href="/dashboard">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Tournaments
          </Link>
        </Button>
      </div>

      <h1 className="text-3xl font-bold font-headline mb-2">{tournament.name}</h1>
      
      <Tabs value={getActiveTab()} className="w-full">
        <TabsList className="grid w-full grid-cols-3 md:w-[400px] mb-6">
          <TabsTrigger value="overview" asChild>
            <Link href={`/tournaments/${tournamentId}`}>
              <Trophy className="mr-2 h-4 w-4" />
              Overview
            </Link>
          </TabsTrigger>
          <TabsTrigger value="players" asChild>
            <Link href={`/tournaments/${tournamentId}/players`}>
              <Users className="mr-2 h-4 w-4" />
              Players
            </Link>
          </TabsTrigger>
          <TabsTrigger value="bracket" asChild>
            <Link href={`/tournaments/${tournamentId}/bracket`}>
              <GitMerge className="mr-2 h-4 w-4" />
              Bracket
            </Link>
          </TabsTrigger>
        </TabsList>
        {children}
      </Tabs>
    </div>
  );
}
