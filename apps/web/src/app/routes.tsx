import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, type RouteObject } from 'react-router-dom';
import { AppLayout } from '../layouts/app-layout';
import { ErrorPage } from '../pages/error-page';
import { Spinner } from '../shared/ui/card';
import { GuestRoute, ProtectedRoute } from './guards';
import { HomeRedirect } from './home-redirect';

function Loading() {
  const { t } = useTranslation();
  return <Spinner label={t('app.loading')} />;
}

function Root() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

export const routes: RouteObject[] = [
  {
    element: <Root />,
    HydrateFallback: Loading,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <GuestRoute />,
        children: [
          {
            path: '/login',
            lazy: async () => ({ Component: (await import('../pages/login-page')).LoginPage }),
          },
          {
            path: '/register',
            lazy: async () => ({
              Component: (await import('../pages/register-page')).RegisterPage,
            }),
          },
        ],
      },
      {
        path: '/onboarding',
        lazy: async () => ({
          Component: (await import('../pages/onboarding-page')).OnboardingPage,
        }),
      },
      {
        element: <AppLayout />,
        children: [
          {
            element: <ProtectedRoute />,
            children: [
              {
                path: '/create',
                lazy: async () => ({
                  Component: (await import('../pages/create-page')).CreatePage,
                }),
              },
              {
                path: '/my-idea/:id',
                lazy: async () => ({
                  Component: (await import('../pages/my-idea-page')).MyIdeaPage,
                }),
              },
              {
                path: '/my-idea/:id/edit',
                lazy: async () => ({
                  Component: (await import('../pages/edit-idea-page')).EditIdeaPage,
                }),
              },
              {
                path: '/notifications',
                lazy: async () => ({
                  Component: (await import('../pages/notifications-page')).NotificationsPage,
                }),
              },
              {
                path: '/settings',
                lazy: async () => ({
                  Component: (await import('../pages/settings-page')).SettingsPage,
                }),
              },
            ],
          },
          { path: '/', element: <HomeRedirect /> },
          {
            path: '/my',
            lazy: async () => ({ Component: (await import('../pages/my-page')).MyPage }),
          },
          {
            path: '/profile',
            lazy: async () => ({ Component: (await import('../pages/profile-page')).ProfilePage }),
          },
          {
            path: '/ideas',
            lazy: async () => ({ Component: (await import('../pages/ideas-page')).IdeasPage }),
          },
          {
            path: '/ideas/:id',
            lazy: async () => ({ Component: (await import('../pages/idea-page')).IdeaPage }),
          },
          {
            path: '/events',
            lazy: async () => ({ Component: (await import('../pages/events-page')).EventsPage }),
          },
          {
            path: '/events/:slug',
            lazy: async () => ({ Component: (await import('../pages/event-page')).EventPage }),
          },
        ],
      },
      {
        path: '*',
        lazy: async () => ({ Component: (await import('../pages/not-found-page')).NotFoundPage }),
      },
    ],
  },
];
