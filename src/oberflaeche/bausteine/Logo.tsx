// Das Zeichen aus public/icon.svg: die Rentenbausteine als Landschaft, oben die Hängematte. Eine Quelle für App, Favicon und Webseite.
import zeichen from '../../../public/icon.svg?raw';

export const Logo = () => <span className="logo" aria-hidden="true" dangerouslySetInnerHTML={{ __html: zeichen }} />;
