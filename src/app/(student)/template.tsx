// Remounts on every navigation, so each page plays the ease-in transition.
export default function StudentTemplate({ children }: { children: React.ReactNode }) {
  return <div className="pf-page flex flex-1 flex-col">{children}</div>;
}
