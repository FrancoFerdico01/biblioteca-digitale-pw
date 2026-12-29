import unittest

from pydantic import ValidationError

from app.schemas import ForgotPasswordIn, UserCreate, UserLogin


class RegistrationValidationTest(unittest.TestCase):
    """Normalizzazione e vincoli dei dati di registrazione."""

    def make_user(self, **overrides):
        # Parte da dati validi e sostituisce solo i campi del caso da provare.
        data = {
            "first_name": "Mario",
            "last_name": "Rossi",
            "email": "Mario@example.com",
            "phone": "+39 123 456 7890",
            "password": "password",
        }
        data.update(overrides)
        return UserCreate(**data)

    def test_valid_contact_details_are_normalized(self):
        """Telefono ed email vengono normalizzati (spazi rimossi, email in minuscolo)."""
        user = self.make_user(phone="  +39 (123) 456-7890  ")
        self.assertEqual(user.phone, "+39 (123) 456-7890")
        self.assertEqual(user.email, "mario@example.com")

    def test_email_must_be_valid(self):
        """Email vuote o prive di dominio valido vengono rifiutate."""
        for email in ("", "mario", "mario@example"):
            with self.subTest(email=email), self.assertRaises(ValidationError):
                self.make_user(email=email)

    def test_email_length_limit_across_auth_forms(self):
        """Il limite di 254 caratteri per l'email vale in registrazione, login e recupero password."""
        domain = ".".join(("a" * 63, "b" * 63, "c" * 57, "com"))
        email = f"{'x' * 64}@{domain}"
        self.assertEqual(len(email), 254)
        for create in (
            lambda value: self.make_user(email=value),
            lambda value: UserLogin(email=value, password="password"),
            lambda value: ForgotPasswordIn(email=value),
        ):
            with self.subTest(form=create):
                self.assertEqual(create(email).email, email)
                with self.assertRaises(ValidationError):
                    create(email.replace("c" * 57, "c" * 58))

    def test_phone_digit_count_and_format(self):
        """Il telefono accetta da 6 a 15 cifre con separatori ammessi e rifiuta lettere o formati errati."""
        # I separatori sono ammessi, ma non contano come cifre del numero.
        for phone in ("123456", "+123456789012345", "+39 (123) 456-7890"):
            with self.subTest(phone=phone):
                self.make_user(phone=phone)
        invalid_phones = (
            "12345", "+1234567890123456", "abcdef", "123+456", "123456" + " " * 15 + "7"
        )
        for phone in invalid_phones:
            with self.subTest(phone=phone), self.assertRaises(ValidationError):
                self.make_user(phone=phone)

    def test_password_length_and_nonblank(self):
        """La password deve avere tra 8 e 128 caratteri e non può essere solo spazi."""
        for password in ("abcdefgh", "x" * 128, "é" * 8):
            with self.subTest(password=password):
                self.assertEqual(self.make_user(password=password).password, password)
        for password in ("short", "x" * 129, " " * 8):
            with self.subTest(password=password), self.assertRaises(ValidationError):
                self.make_user(password=password)

    def test_non_string_phone_is_rejected(self):
        """Un telefono numerico (non stringa) viene rifiutato."""
        with self.assertRaises(ValidationError):
            self.make_user(phone=123456)


if __name__ == "__main__":
    unittest.main()
