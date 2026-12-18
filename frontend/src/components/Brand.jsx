const assetBase = import.meta.env.BASE_URL;

export function BrandMark() {
    return <img src={assetBase + 'speakflow-symbol.svg'} width="40" height="40" alt="" className="size-10 shrink-0" />;
}

export default function Brand({ as: Heading = 'span', subtitle }) {
    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark />
            <div className="min-w-0">
                <Heading className="block">
                    <img src={assetBase + 'speakflow-wordmark.svg'} width="112" height="23" alt="SpeakFlow" className="h-auto w-28 sm:w-32" />
                </Heading>
                {subtitle && <p className="mt-1 truncate text-xs text-sf-muted">{subtitle}</p>}
            </div>
        </div>
    );
}
