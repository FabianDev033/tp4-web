import { ParticipantPage } from "./pages/ParticipantPage";
import { ScreenPage } from "./pages/ScreenPage";

export function App() {
  return window.location.pathname === "/screen" ? <ScreenPage /> : <ParticipantPage />;
}
