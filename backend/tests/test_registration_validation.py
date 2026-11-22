import unittest

from pydantic import ValidationError

from app.schemas import UserCreate


class RegistrationValidationTest(unittest.TestCase):
    def make_user(self, **overrides):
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
        user = self.make_user(phone="  +39 (123) 456-7890  ")
        self.assertEqual(user.phone, "+39 (123) 456-7890")
        self.assertEqual(user.email, "mario@example.com")

    def test_email_must_be_valid(self):
        for email in ("", "mario", "mario@example"):
            with self.subTest(email=email), self.assertRaises(ValidationError):
                self.make_user(email=email)

    def test_phone_digit_count_and_format(self):
        for phone in ("123456", "+123456789012345", "+39 (123) 456-7890"):
            with self.subTest(phone=phone):
                self.make_user(phone=phone)
        for phone in ("12345", "+1234567890123456", "abcdef", "123+456", "123456" + " " * 15 + "7"):
            with self.subTest(phone=phone), self.assertRaises(ValidationError):
                self.make_user(phone=phone)

    def test_password_length_and_nonblank(self):
        for password in ("abcdefgh", "x" * 128, "é" * 8):
            with self.subTest(password=password):
                self.assertEqual(self.make_user(password=password).password, password)
        for password in ("short", "x" * 129, " " * 8):
            with self.subTest(password=password), self.assertRaises(ValidationError):
                self.make_user(password=password)

    def test_non_string_phone_is_rejected(self):
        with self.assertRaises(ValidationError):
            self.make_user(phone=123456)


if __name__ == "__main__":
    unittest.main()
