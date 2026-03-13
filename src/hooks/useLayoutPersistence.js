import { useCallback, useEffect, useState } from 'react';
import { getDefaultLayout, WIDGETS } from '../utils/widgetRegistry';

const STORAGE_KEY = 'helix-dashboard-layout';
const STORAGE_VERSION = 5;

const getStorage = () => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
};

const cloneLayoutItems = (layout = []) => layout.map((item) => ({ ...item }));

const sortLayoutItems = (layout = []) =>
  [...layout].sort(
    (left, right) =>
      left.y - right.y || left.x - right.x || left.i.localeCompare(right.i)
  );

const capMinWidth = (item, width) =>
  typeof item.minW === 'number' ? Math.min(item.minW, width) : undefined;

const capMinHeight = (item) =>
  typeof item.minH === 'number' ? item.minH : undefined;

const buildResponsiveItem = (item, nextProps) => {
  const nextItem = {
    ...item,
    ...nextProps,
  };

  if (typeof nextItem.minW === 'number') {
    nextItem.minW = Math.min(nextItem.minW, nextItem.w);
  }

  return nextItem;
};

const stackLayout = (layout, width) => {
  let cursorY = 0;

  return sortLayoutItems(layout).map((item) => {
    const stackedItem = buildResponsiveItem(item, {
      x: 0,
      y: cursorY,
      w: width,
      minW: capMinWidth(item, width),
      minH: capMinHeight(item),
    });

    cursorY += stackedItem.h;
    return stackedItem;
  });
};

const generateResponsiveLayouts = (lgLayout = []) => {
  const baseLayout = sortLayoutItems(cloneLayoutItems(lgLayout));

  return {
    lg: baseLayout,
    md: baseLayout.map((item) => {
      const w = Math.min(item.w, 10);
      const x = Math.min(item.x, Math.max(0, 10 - w));

      return buildResponsiveItem(item, {
        x,
        w,
        minW: capMinWidth(item, w),
        minH: capMinHeight(item),
      });
    }),
    sm: stackLayout(baseLayout, 6),
    xs: stackLayout(baseLayout, 1),
  };
};

const normalizeLayouts = (layouts, role) => {
  const fallbackLayouts = generateResponsiveLayouts(getDefaultLayout(role));
  const lg =
    Array.isArray(layouts?.lg)
      ? sortLayoutItems(cloneLayoutItems(layouts.lg))
      : fallbackLayouts.lg;
  const generatedLayouts = generateResponsiveLayouts(lg);

  return {
    lg,
    md: Array.isArray(layouts?.md)
      ? cloneLayoutItems(layouts.md)
      : generatedLayouts.md,
    sm: Array.isArray(layouts?.sm)
      ? cloneLayoutItems(layouts.sm)
      : generatedLayouts.sm,
    xs: Array.isArray(layouts?.xs)
      ? cloneLayoutItems(layouts.xs)
      : generatedLayouts.xs,
  };
};

const loadLayout = (role) => {
  const storage = getStorage();
  const defaultLayouts = generateResponsiveLayouts(getDefaultLayout(role));

  if (!storage) {
    return defaultLayouts;
  }

  try {
    const rawValue = storage.getItem(STORAGE_KEY);

    if (!rawValue) {
      return defaultLayouts;
    }

    const parsedValue = JSON.parse(rawValue);

    if (
      parsedValue?.version !== STORAGE_VERSION ||
      parsedValue?.role !== role ||
      !parsedValue?.layouts
    ) {
      return defaultLayouts;
    }

    return normalizeLayouts(parsedValue.layouts, role);
  } catch (error) {
    return defaultLayouts;
  }
};

export default function useLayoutPersistence(role) {
  const [layouts, setLayouts] = useState(() => loadLayout(role));
  const [isLocked, setIsLocked] = useState(true);

  useEffect(() => {
    setLayouts(loadLayout(role));
    setIsLocked(true);
  }, [role]);

  const saveLayout = useCallback(
    (newLayouts) => {
      const normalizedLayouts = normalizeLayouts(newLayouts, role);
      const storage = getStorage();

      setLayouts(normalizedLayouts);

      if (!storage) {
        return;
      }

      try {
        storage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            version: STORAGE_VERSION,
            role,
            layouts: normalizedLayouts,
            savedAt: new Date().toISOString(),
          })
        );
      } catch (error) {
        // Ignore storage write failures and keep in-memory state updated.
      }
    },
    [role]
  );

  const onLayoutChange = useCallback(
    (currentLayout, allLayouts) => {
      const nextLayouts = allLayouts
        ? normalizeLayouts(allLayouts, role)
        : generateResponsiveLayouts(currentLayout);

      saveLayout(nextLayouts);
    },
    [role, saveLayout]
  );

  const resetLayout = useCallback(() => {
    const storage = getStorage();
    const defaultLayouts = generateResponsiveLayouts(getDefaultLayout(role));

    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch (error) {
        // Ignore storage removal failures and reset in-memory state.
      }
    }

    setLayouts(defaultLayouts);
  }, [role]);

  const addWidget = useCallback(
    (widgetId) => {
      const widget = WIDGETS[widgetId];

      if (!widget) {
        return;
      }

      const currentLgLayout = Array.isArray(layouts?.lg) ? layouts.lg : [];

      if (currentLgLayout.some((item) => item.i === widgetId)) {
        return;
      }

      const maxY = currentLgLayout.reduce(
        (currentMax, item) => Math.max(currentMax, item.y + item.h),
        0
      );

      const nextLgLayout = [
        ...currentLgLayout,
        {
          i: widgetId,
          x: 0,
          y: maxY,
          w: widget.defaultLayout.w,
          h: widget.defaultLayout.h,
          minW: widget.defaultLayout.minW,
          minH: widget.defaultLayout.minH,
        },
      ];

      saveLayout(generateResponsiveLayouts(nextLgLayout));
    },
    [layouts, saveLayout]
  );

  const removeWidget = useCallback(
    (widgetId) => {
      saveLayout({
        lg: (layouts?.lg ?? []).filter((item) => item.i !== widgetId),
        md: (layouts?.md ?? []).filter((item) => item.i !== widgetId),
        sm: (layouts?.sm ?? []).filter((item) => item.i !== widgetId),
        xs: (layouts?.xs ?? []).filter((item) => item.i !== widgetId),
      });
    },
    [layouts, saveLayout]
  );

  const updateWidgetHeight = useCallback(
    (widgetId, newH) => {
      setLayouts((prev) => {
        const lgLayout = prev?.lg;
        if (!Array.isArray(lgLayout)) return prev;

        const item = lgLayout.find((it) => it.i === widgetId);
        if (!item || item.h === newH) return prev;

        const updatedLg = lgLayout.map((it) =>
          it.i === widgetId ? { ...it, h: newH } : it
        );

        return generateResponsiveLayouts(updatedLg);
      });
    },
    []
  );

  return {
    layouts,
    isLocked,
    setIsLocked,
    onLayoutChange,
    resetLayout,
    addWidget,
    removeWidget,
    updateWidgetHeight,
  };
}
