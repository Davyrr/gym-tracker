from django import forms

from .models import Exercise

INPUT_CLASSES = (
    "w-full rounded-lg border border-slate-300 px-3 py-2 "
    "focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
)


class ExerciseForm(forms.ModelForm):
    class Meta:
        model = Exercise
        fields = ["name", "muscle_group", "equipment"]
        widgets = {
            "name": forms.TextInput(
                attrs={"class": INPUT_CLASSES, "placeholder": "e.g. Cable Y-Raise"}
            ),
            "muscle_group": forms.Select(attrs={"class": INPUT_CLASSES}),
            "equipment": forms.Select(attrs={"class": INPUT_CLASSES}),
        }

    def __init__(self, *args, user, **kwargs):
        super().__init__(*args, **kwargs)
        self.user = user

    def clean_name(self):
        name = self.cleaned_data["name"].strip()
        if Exercise.objects.available_to(self.user).filter(name__iexact=name).exists():
            raise forms.ValidationError("You already have an exercise with this name.")
        return name

    def save(self, commit=True):
        exercise = super().save(commit=False)
        exercise.owner = self.user
        if commit:
            exercise.save()
        return exercise
