import { BrowserRouter } from "react-router";
import { ThemeProvider } from "./contexts/ThemeProvider";
import { AuthProvider } from "./contexts/AuthProvider";
import AppRoutes from "./routes/AppRoutes";
import TituloPagina from "./components/TituloPagina";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <TituloPagina />
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}