import { createBrowserRouter, RouterProvider } from 'react-router-dom';

function Placeholder() {
  return <h1>Route Select</h1>;
}

const router = createBrowserRouter([{ path: '/', element: <Placeholder /> }]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
