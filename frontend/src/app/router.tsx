import { createBrowserRouter, Navigate } from 'react-router-dom';
import HomePage from '../pages/HomePage';
import AccountPage from '../pages/AccountPage';
import AdminPage from '../pages/AdminPage';
import LoginPage from '../pages/LoginPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import ProjectsPage from '../pages/ProjectsPage';
import EditorPage from '../pages/EditorPage';
export const router = createBrowserRouter([
  {path:'/', element:<HomePage/>},
  {path:'/login',element:<LoginPage/>},
  {path:'/forgot-password',element:<ForgotPasswordPage/>},
  {path:'/reset-password',element:<ResetPasswordPage/>},
  {path:'/projects',element:<ProjectsPage/>},
  {path:'/account',element:<AccountPage/>},
  {path:'/admin',element:<AdminPage/>},
  {path:'/editor/:projectId',element:<EditorPage/>},
  {path:'*',element:<Navigate to="/" replace/>},
]);
