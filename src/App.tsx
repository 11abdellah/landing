import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import ThankYou from "./pages/ThankYou";
import Admin from "./pages/Admin";
import { SettingsProvider } from "./context/SettingsContext";
export default function App() {
  return (
      <SettingsProvider>
  <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/thank-you" element={<ThankYou />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </BrowserRouter>
</SettingsProvider>
  );
}
