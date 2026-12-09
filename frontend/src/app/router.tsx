import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom';
import type { ComponentType } from 'react';
import HomePage from '../pages/HomePage';
import { authSession } from '../services/authSession';

function WorkspaceAccess() {
  const { pathname, search } = useLocation();
  return authSession.isLoggedIn() ? <Outlet /> : <Navigate to="/login" replace state={{ returnTo: pathname + search }} />;
}

function LoadingPage() {
  return <main className="lumina-route-loading" role="status">Đang mở Lumina Studio…</main>;
}

function page(path: string, load: () => Promise<{ default: ComponentType }>) {
  return { path, lazy: async () => ({ Component: (await load()).default }), HydrateFallback: LoadingPage };
}

export const router = createBrowserRouter([
  {path:'/', element:<HomePage/>},
  page('/login', () => import('../pages/LoginPage')),
  page('/forgot-password', () => import('../pages/ForgotPasswordPage')),
  page('/reset-password', () => import('../pages/ResetPasswordPage')),
  { element: <WorkspaceAccess />, HydrateFallback: LoadingPage, children: [
    page('/projects', () => import('../pages/ProjectsPage')),
    page('/account', () => import('../pages/AccountPage')),
    page('/admin', () => import('../pages/AdminPage')),
    page('/editor/:projectId', () => import('../pages/EditorPage')),
  ] },
  {path:'*',element:<Navigate to="/" replace/>},
]);
