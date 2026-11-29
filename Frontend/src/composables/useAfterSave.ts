import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTabsStore } from "@/stores/tabsStore";

interface UseAfterSaveOptions {
  /** Fungsi untuk reset form ke kondisi awal (isi baru) */
  onReset: () => void;
}

const RELATED_BROWSE_PATHS: Record<string, string[]> = {
  "/daftar/formasi": ["/daftar/salesman", "/daftar/salesman-aktif"],
  "/daftar/salesman": ["/daftar/formasi"],
  "/daftar/salesman-aktif": ["/daftar/formasi"],
};

export function useAfterSave(options: UseAfterSaveOptions) {
  const route = useRoute();
  const router = useRouter();
  const tabsStore = useTabsStore();
  const savedNomor = ref("");

  const resolveBrowsePath = (): string => {
    const browseRouteName = route.meta?.browseRoute;
    if (browseRouteName) {
      try {
        return router.resolve({ name: String(browseRouteName) }).path;
      } catch {
        /* fallback ke path */
      }
    }
    return route.path.replace(/\/(create|edit\/.*)$/, "");
  };

  /** Handle post-save action: "new" = stay & reset, "close" = close tab */
  const handlePostSave = (action: "new" | "close", nomor: string) => {
    savedNomor.value = nomor;
    const browsePath = resolveBrowsePath();
    if (browsePath) {
      tabsStore.markDirty(browsePath);
      for (const rel of RELATED_BROWSE_PATHS[browsePath] || []) {
        tabsStore.markDirty(rel);
      }
    }
    if (action === "new") {
      options.onReset();
    } else {
      tabsStore.closeTab(tabsStore.activeTabId);
    }
  };

  return {
    savedNomor,
    handlePostSave,
  };
}
