from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from players.models import PlayerCategory


CATEGORIES = (
    ("D+", "d-plus", 1),
    ("D", "d", 2),
    ("P+", "p-plus", 3),
    ("P", "p", 4),
    ("B+", "b-plus", 5),
    ("B", "b", 6),
    ("G", "g", 7),
)


class Command(BaseCommand):
    help = "Create or update the seven BBA AMAYUR player categories in hierarchy order."

    @transaction.atomic
    def handle(self, *args, **options):
        existing = list(PlayerCategory.objects.select_for_update().all())
        assigned = set()
        matched = {}
        for name, slug, _ in CATEGORIES:
            by_name = next((item for item in existing if item.pk not in assigned and item.name == name), None)
            category = by_name or next(
                (item for item in existing if item.pk not in assigned and item.slug == slug), None
            )
            if category:
                matched[name] = category
                assigned.add(category.pk)

        extras = [item for item in existing if item.pk not in assigned]
        referenced = [item.name for item in extras if item.players.exists()]
        if referenced:
            raise CommandError(
                "Cannot reduce categories to the required seven without changing player-category relationships. "
                f"Reassign these categories manually first: {', '.join(referenced)}"
            )

        PlayerCategory.objects.filter(pk__in=[item.pk for item in extras]).delete()

        # Free legacy slugs/names (for example auto-slugged D+ and D) before applying canonical values.
        for item in matched.values():
            PlayerCategory.objects.filter(pk=item.pk).update(name=f"__seed_tmp_{item.pk}", slug=f"seed-tmp-{item.pk}")

        for name, slug, sort_order in CATEGORIES:
            category = matched.get(name)
            values = {"name": name, "slug": slug, "sort_order": sort_order, "is_active": True}
            if category:
                PlayerCategory.objects.filter(pk=category.pk).update(**values)
            else:
                PlayerCategory.objects.create(**values)

        self.stdout.write(self.style.SUCCESS("Seeded the seven player categories in hierarchy order."))
