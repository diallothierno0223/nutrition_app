// Maintien en activité (ticket 25) : une tâche planifiée appelle ping() chaque jour avec la clé publique, sans compte,
// pour que le projet gratuit ne soit pas mis en pause. ping() écrit l'heure de l'appel et ne renvoie rien de personnel.
import { describe, expect, it } from "vitest";
import { clientAnonyme } from "./supabase-local.ts";

describe("ping du maintien en activité", () => {
  it("répond sans compte avec l'heure du dernier appel, qu'il vient d'enregistrer", async () => {
    const avant = Date.now();
    const { data, error } = await clientAnonyme().rpc("ping");
    expect(error).toBeNull();
    const enregistre = new Date(data as string).getTime();
    expect(enregistre).toBeGreaterThanOrEqual(avant - 5_000);
    expect(enregistre).toBeLessThanOrEqual(Date.now() + 5_000);
  });

  it("avance l'heure enregistrée à chaque appel", async () => {
    const premier = await clientAnonyme().rpc("ping");
    expect(premier.error).toBeNull();
    const second = await clientAnonyme().rpc("ping");
    expect(second.error).toBeNull();
    expect(new Date(second.data as string).getTime()).toBeGreaterThanOrEqual(new Date(premier.data as string).getTime());
  });
});
