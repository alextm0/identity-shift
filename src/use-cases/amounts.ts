/** One or two round amounts that are worth a button: small targets count one by one, big ones in handfuls. */
export function amountSteps(target: number): number[] {
  if (target <= 5) return [1];
  if (target <= 20) return [1, 5];
  if (target <= 60) return [5, 15];
  if (target <= 200) return [10, 30];
  const nice = (value: number) => {
    const size = 10 ** Math.floor(Math.log10(value));
    return ([1, 2, 5, 10].find((step) => step * size >= value) ?? 10) * size;
  };
  return [nice(target / 20), nice(target / 5)];
}
