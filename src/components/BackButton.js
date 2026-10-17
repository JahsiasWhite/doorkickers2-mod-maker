import { Link, useLocation, useParams } from 'react-router-dom';

// Links up to the parent menu (e.g. /equipment/armor -> /equipment).
// When editing a saved item (/equipment/armor/<id>) it skips the blank editor.
const BackButton = ({ text, to }) => {
  const { pathname } = useLocation();
  const { itemId } = useParams();
  const levels = itemId ? 2 : 1;
  const parent =
    pathname.replace(/\/$/, '').split('/').slice(0, -levels).join('/') || '/';

  return (
    <Link
      to={to || parent}
      className="inline-block mb-8 text-blue-500 hover:text-blue-600"
    >
      {`← Back ${text ? 'to ' + text : ''}`}
    </Link>
  );
};

export default BackButton;
