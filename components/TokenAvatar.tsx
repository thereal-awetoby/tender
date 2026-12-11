/** Token logo from CoinGecko, or the token's first letter when there isn't one. */
export default function TokenAvatar({
  symbol,
  image,
  size = 'md',
}: {
  symbol: string;
  image: string | null;
  size?: 'sm' | 'md';
}) {
  const cls = size === 'sm' ? 'avatar avatar-sm' : 'avatar';
  return (
    <span className={cls}>{image ? <img src={image} alt="" loading="lazy" /> : symbol.charAt(0).toUpperCase()}</span>
  );
}
