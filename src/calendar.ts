export const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const pad = (v: number) => String(v).padStart(2, "0");
export function readable(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return m ? (d ? d + " " : "") + months[m - 1] + " " + y : date;
}
