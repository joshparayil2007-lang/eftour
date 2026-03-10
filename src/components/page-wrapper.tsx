'use client'
import { usePathname, useRouter } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { AppFooter } from '@/components/app-footer'
import { useUser } from '@/firebase'
import { useEffect } from 'react'
import { Skeleton } from './ui/skeleton'

const unprotectedRoutes = ['/', '/login', '/signup', '/forgot-password'];
const authRoutes = ['/login', '/signup', '/forgot-password'];

export function PageWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isUserLoading } = useUser()

  const isAuthPage = authRoutes.includes(pathname);
  const isProtectedRoute = !unprotectedRoutes.includes(pathname) && pathname !== '/tournaments' && !pathname.startsWith('/tournaments/');

  useEffect(() => {
    if (!isUserLoading) {
      if (user && isAuthPage) {
        router.replace('/tournaments')
      }
      if (!user && (pathname.startsWith('/tournaments') || isProtectedRoute)) {
        router.replace('/login')
      }
    }
  }, [pathname, router, user, isUserLoading, isAuthPage, isProtectedRoute])

  if (isUserLoading && (pathname.startsWith('/tournaments') || isProtectedRoute)) {
    return (
      <div className="flex flex-col min-h-screen">
        <AppHeader />
        <main className="flex-1 container py-8 space-y-8">
            <Skeleton className="h-12 w-1/4" />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
              <Skeleton className="h-64" />
            </div>
        </main>
        <AppFooter />
      </div>
    )
  }

  if ((!user && (pathname.startsWith('/tournaments') || isProtectedRoute))) {
    return null;
  }

  if (isAuthPage && user) {
      return null;
  }
  
  if (isAuthPage) {
    return <>{children}</>
  }

  return (
    <div className="flex flex-col min-h-screen">
      <AppHeader />
      <main className="flex-1">{children}</main>
      <AppFooter />
    </div>
  )
}
