// T5 plug-in: main.ts loads ./T*/slot.ts and registers createPane() as a side pane
// ("Drivers", key V, `pane=drivers` in view links). The drivers document comes from
// T17's pack (data/pkg/drivers.json.gz when built, else the committed fixture pack,
// which carries fixtures/samples/drivers.sample.json).
import type { DriversDoc } from "../shared/contracts";
import type { PaneSlot } from "../T5/types";
import { defaultPack, type Pack } from "../T17/loader";
import { DriversPane, type DriversLoader } from "./pane";

export function packLoader(pack: () => Pack = defaultPack): DriversLoader {
  let p: Promise<DriversDoc | null> | null = null;
  return () => (p ??= pack().drivers());
}

export function createPane(): PaneSlot {
  return new DriversPane(packLoader());
}
