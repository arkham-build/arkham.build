import type { StateCreator } from "zustand";
import { dehydrate } from "../persist";
import type { StoreState } from ".";
import type { FanMadeDataSlice, FanMadeDataState } from "./fan-made-data.types";

function getInitialFanMadeData(): FanMadeDataState {
  return {
    projects: {},
  };
}

export const createFanMadeDataSlice: StateCreator<
  StoreState,
  [],
  [],
  FanMadeDataSlice
> = (set, get) => ({
  fanMadeData: getInitialFanMadeData(),

  async addFanMadeProject(payload) {
    const { parseFanMadeProject, validateFanMadeProject } =
      await import("../lib/fan-made-project-validation");
    const project = parseFanMadeProject(payload);
    validateFanMadeProject(project);

    const { code } = project.meta;

    set((state) => ({
      ...state,
      fanMadeData: {
        ...state.fanMadeData,
        projects: {
          ...state.fanMadeData.projects,
          [code]: project,
        },
      },
    }));

    await dehydrate(get(), "app", { requestPersistence: true });

    return project.meta.code;
  },

  async removeFanMadeProject(id) {
    set((state) => {
      const { [id]: _, ...projects } = state.fanMadeData.projects;

      return {
        ...state,
        fanMadeData: {
          ...state.fanMadeData,
          projects,
        },
      };
    });

    await dehydrate(get(), "app");
  },
});
