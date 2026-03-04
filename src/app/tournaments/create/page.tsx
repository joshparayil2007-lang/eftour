import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function CreateTournamentPage() {
  return (
    <div className="container py-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <Button asChild variant="ghost" className="-ml-4">
            <Link href="/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
            </Link>
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Create a New Tournament</CardTitle>
            <CardDescription>Fill in the details below to set up your new eFootball tournament.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-6">
              <div className="grid gap-2">
                <Label htmlFor="name">Tournament Name</Label>
                <Input id="name" placeholder="e.g., Summer Kickoff 2024" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="format">Tournament Format</Label>
                <Select>
                  <SelectTrigger id="format">
                    <SelectValue placeholder="Select a format" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single-elimination">Single Elimination</SelectItem>
                    <SelectItem value="group-stage">Group Stage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="participants">Max Number of Participants</Label>
                <Input id="participants" type="number" placeholder="e.g., 16" />
              </div>
              <Button type="submit" className="w-full">Create Tournament</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
