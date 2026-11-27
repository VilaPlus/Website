import { useContent } from '../../content/store';

const HEX = /^#[0-9a-f]{6}$/i;

/** Cores escolhidas no backoffice. */
export function ThemeStyle() {
  const { theme } = useContent();
  const vars = Object.entries(theme).filter(([k, v]) => /^[a-z]+$/.test(k) && HEX.test(v));
  return <style>{`:root{${vars.map(([k, v]) => `--${k}:${v}`).join(';')}}`}</style>;
}
