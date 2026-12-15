import AppRoutes from "./routes/AppRoutes";
import { NotifikasiProvider } from "./components/NotifikasiProvider";

function App() {
  return (
    <NotifikasiProvider>
      <AppRoutes />
    </NotifikasiProvider>
  );
}

export default App