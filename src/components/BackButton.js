import { Link, useLocation } from 'react-router-dom';

// Links one level up from the current page (e.g. /equipment/armor -> /equipment)
const BackButton = ({ text, to }) => {
  const { pathname } = useLocation();
  const parent = pathname.replace(/\/[^/]+\/?$/, '') || '/';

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
