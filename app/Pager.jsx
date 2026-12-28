export default function Pager({ page, total, label = 'page', href, onPage, loop = false }) {
  if (total < 2) return null;
  return <nav className="vmPager" aria-label={label + ' navigation'}>
    {[-1, 1].map(step => {
      const target = page + step;
      const disabled = !loop && (target < 1 || target > total);
      const text = (step < 0 ? 'Previous ' : 'Next ') + label;
      if (href && !disabled) return <a key={step} aria-label={text} href={href(target)} />;
      return <button key={step} type="button" disabled={disabled} aria-label={text}
        onClick={onPage ? () => onPage((target - 1 + total) % total + 1) : undefined} />;
    })}
    <span aria-live="polite" aria-atomic="true">
      {String(page).padStart(2, '0')}
      <i style={{ '--fill': page / total }} />
      <em>{String(total).padStart(2, '0')}</em>
    </span>
  </nav>;
}
