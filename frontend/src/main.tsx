import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './app/router';
import './styles/lumina.css';
import './styles/product-refresh.css';
import './styles/lumina-responsive-v5.css';
import './styles/workspace-v6.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><RouterProvider router={router}/></React.StrictMode>);
