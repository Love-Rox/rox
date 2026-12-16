import type { StorybookConfig } from "@storybook/react-vite";
import { getSharedVitePlugins } from "../vite-plugins.ts";

const config: StorybookConfig = {
  stories: ["../src/components/ui/__stories__/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-a11y"],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  core: {
    builder: {
      name: "@storybook/builder-vite",
      // ルートの vite.config.ts は vp lint/fmt 専用なので Storybook では読み込まない
      options: { viteConfigPath: null },
    },
  },
  viteFinal: async (config) => {
    config.plugins = config.plugins || [];
    config.plugins.push(...getSharedVitePlugins());
    return config;
  },
};

export default config;
