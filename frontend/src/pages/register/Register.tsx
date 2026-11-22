import Form from '../../components/form/Form';
import { useTranslation } from 'react-i18next';
import './register.css';

const Register = () => {
  const { t } = useTranslation("form");
  return (
    <div className="register-container">
       <Form headerText={t("register")} buttonText={t("register")} />
    </div>
  );
};

export default Register;