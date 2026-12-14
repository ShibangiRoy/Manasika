import { useEffect, useRef } from "react";
import { useAuth } from "../lib/auth";
import { useT } from "../lib/i18n";
import { clearAccountDataFromDevice, deviceHasGuestData, startSync, stopSync } from "../lib/sync";
import { readSavedValue } from "../lib/storage";
import { useFeedback } from "./Feedback";

/** Starts and stops account sync as people sign in and out. Renders nothing. */
export function AccountSync() {
  const auth = useAuth();
  const t = useT();
  const { confirm, toast } = useFeedback();
  const asked = useRef<string | null>(null);

  useEffect(() => {
    if (auth.status === "loading" || auth.status === "disabled") return;
    if (auth.status === "signed-out") {
      stopSync();
      // Data on this device belonged to an account that is no longer signed in: remove it.
      const owned = Boolean(readSavedValue<string>("manasika.sync.owner.v1", ""));
      if (owned) clearAccountDataFromDevice();
      // Signed in on this page but signed out before the first sync finished.
      else if (asked.current) clearAccountDataFromDevice({ keepBackup: true });
      asked.current = null;
      return;
    }
    if (auth.status !== "signed-in") return;
    const { uid } = auth.user;
    if (asked.current === uid) return;
    asked.current = uid;
    void (async () => {
      let bring = true;
      if (deviceHasGuestData(uid)) {
        bring = await confirm({
          title: t("Bring this device’s data into your account?"),
          message: t("Your check-ins, reflections, goals and other entries from this browser will be added to your account, so you can see them on any device. Nothing is duplicated."),
          confirmLabel: t("Bring my data"),
          cancelLabel: t("Keep it separate"),
        });
        if (!bring) toast({ message: t("Your account’s data is shown here now. A copy of the earlier data is kept on this device and included in exports.") });
      }
      await startSync(uid, bring);
    })();
  }, [auth, confirm, t, toast]);

  return null;
}
