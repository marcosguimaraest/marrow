/** Reactive parent props for mounted drawer lifecycle tests. */
export function reactiveProps<T extends object>(initial:T):T { const props = $state(initial); return props; }
