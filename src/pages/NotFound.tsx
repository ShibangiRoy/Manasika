import { Button } from "../components/ui";
import { type Page } from "../types";

export function NotFound({ setPage }: { setPage: (page: Page) => void }) {
  return (
    <div className="page not-found-page">
      <p className="not-found-code" aria-hidden="true">404</p>
      <h1>This page drifted away</h1>
      <p>The link may be old or mistyped. Everything else is right where you left it.</p>
      <div className="not-found-actions">
        <Button onClick={() => setPage("dashboard")} icon="arrow">Go to My Space</Button>
        <Button variant="ghost" onClick={() => setPage("home")}>Back to the home page</Button>
      </div>
    </div>
  );
}
