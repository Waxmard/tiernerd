const DEVICE = 'iPhone 15';
const DIALOGS = 'dismiss';
const TIMEOUT = 10_000;
const MAX_FADE = 2_000;
const ACTIONS = ['click', 'fill', 'type', 'check', 'uncheck', 'select'];

export async function start(browser, url) {
  const page = await browser.open({ name: 'verify', app: 'own' });
  await page.emulate({ device: DEVICE });
  await page.setDialogs(DIALOGS);
  await page.goto(url);

  const settle = () =>
    page.evaluate(async (maxFade) => {
      const fades = document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map((animation) => animation.finished);
      await Promise.race([Promise.allSettled(fades), new Promise((resolve) => setTimeout(resolve, maxFade))]);
    }, MAX_FADE);

  const onScreen = async () => {
    const { elements } = await page.observe({ viewportOnly: true });
    return elements
      .filter(({ name }) => name)
      .slice(0, 40)
      .map(({ role, name }) => `${role} "${name.slice(0, 60)}"`)
      .join(', ');
  };

  const waitFor = async (selector, { state, hidden, timeout = TIMEOUT } = {}) => {
    if (hidden || state === 'hidden' || state === 'detached') {
      return page.waitForSelector(selector, { hidden: true, timeout });
    }
    try {
      return await page.waitForSelector(selector, { visible: true, timeout });
    } catch (error) {
      throw new Error(`${error.message}\nOn screen: ${await onScreen()}`, { cause: error });
    }
  };

  const actions = Object.fromEntries(
    ACTIONS.map((action) => [
      action,
      async (selector, ...args) => {
        await waitFor(selector);
        await settle();
        return page[action](selector, ...args);
      },
    ]),
  );

  return {
    ...page,
    ...actions,
    waitFor,
    waitForSelector: waitFor,
    observe: async (options) => {
      await settle();
      return page.observe(options);
    },
    screenshot: async (options) => {
      await settle();
      return page.screenshot(options);
    },
  };
}
