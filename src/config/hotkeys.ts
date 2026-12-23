const MODIFIERS = ['Ctrl', 'Alt', 'Shift', 'Super'] as const;

function keyFromCode(code: string): string | null {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;

  const namedKeys: Record<string, string> = {
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    ArrowUp: 'Up',
    Backspace: 'Backspace',
    Delete: 'Delete',
    End: 'End',
    Enter: 'Enter',
    Escape: 'Escape',
    Home: 'Home',
    Insert: 'Insert',
    PageDown: 'PageDown',
    PageUp: 'PageUp',
    Space: 'Space',
    Tab: 'Tab',
  };
  return namedKeys[code] ?? null;
}

export function captureHotkey(event: KeyboardEvent): string | null {
  const key = keyFromCode(event.code);
  if (!key) return null;

  const modifiers: string[] = [];
  if (event.ctrlKey) modifiers.push('Ctrl');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey) modifiers.push('Shift');
  if (event.metaKey) modifiers.push('Super');
  if (modifiers.length === 0) return null;

  return [...modifiers, key].join('+');
}

export function isValidHotkey(combo: string): boolean {
  const parts = combo.split('+').map((part) => part.trim());
  if (parts.length < 2 || parts.some((part) => !part)) return false;

  const key = parts.pop()!;
  const modifiers = parts.map((part) => part.toLowerCase());
  const hasUniqueModifiers = new Set(modifiers).size === modifiers.length;
  const hasOnlyModifiers = modifiers.every((modifier) =>
    ['ctrl', 'control', 'alt', 'shift', 'super', 'commandorcontrol'].includes(modifier),
  );
  const validKey =
    /^[A-Z0-9]$/i.test(key) ||
    /^F([1-9]|1[0-2])$/i.test(key) ||
    /^(Down|Left|Right|Up|Backspace|Delete|End|Enter|Escape|Home|Insert|PageDown|PageUp|Space|Tab)$/i.test(
      key,
    );

  return hasUniqueModifiers && hasOnlyModifiers && validKey;
}

export function matchesHotkey(event: KeyboardEvent, combo: string): boolean {
  if (!isValidHotkey(combo) || event.repeat) return false;

  const parts = combo.split('+').map((part) => part.trim());
  const key = parts.pop()!;
  const modifiers = new Set(parts.map((part) => part.toLowerCase()));
  const commandOrControl = modifiers.has('commandorcontrol');
  const control = modifiers.has('ctrl') || modifiers.has('control') || commandOrControl;
  const wantsSuper = modifiers.has('super') || commandOrControl;

  if (commandOrControl) {
    if (!(event.ctrlKey || event.metaKey)) return false;
  } else {
    if (event.ctrlKey !== control) return false;
    if (event.metaKey !== wantsSuper) return false;
  }
  if (event.altKey !== modifiers.has('alt')) return false;
  if (event.shiftKey !== modifiers.has('shift')) return false;

  const eventKey = keyFromCode(event.code);
  return eventKey !== null && eventKey.toLowerCase() === key.toLowerCase();
}
