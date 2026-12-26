/** A 2x2 brick seen from above, with one stud lifted. */
export default function Mark() {
  return <svg className="mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--acc)" />
    <g fill="var(--on)"><circle cx="10.5" cy="21.5" r="4" opacity=".55" /><circle cx="21.5" cy="21.5" r="4" opacity=".55" /><circle cx="10.5" cy="10.5" r="4" opacity=".55" /><circle cx="21.5" cy="10.5" r="5" /></g></svg>;
}
