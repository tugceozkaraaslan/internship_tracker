from datetime import date
from typing import Annotated, Literal, TypedDict

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    HttpUrl,
    StrictBool,
    StringConstraints,
    TypeAdapter,
    with_config,
)

Status = Literal["Başvurulacak", "Başvuruldu", "Mülakat", "Teklif", "Ret"]
ApplicationId = Annotated[str, StringConstraints(strict=True, min_length=1)]
Company = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1, max_length=100)]
Position = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1, max_length=120)]
Country = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1, max_length=80)]
Notes = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, max_length=3000)]
http_url = TypeAdapter(HttpUrl)


def validate_date(value: str) -> str:
    date.fromisoformat(value)
    return value


def validate_url(value: str) -> str:
    if value:
        http_url.validate_python(value)
    return value


ApplicationDate = Annotated[
    str, StringConstraints(strict=True, pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"),
    AfterValidator(validate_date),
]
ApplicationUrl = Annotated[
    str, StringConstraints(strict=True, strip_whitespace=True, max_length=2000),
    AfterValidator(validate_url),
]


class ApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    company: Company
    position: Position
    country: Country
    date: ApplicationDate
    status: Status
    url: ApplicationUrl = ""
    notes: Notes = ""
    isDemo: StrictBool = False


@with_config(ConfigDict(extra="forbid"))
class ApplicationPatch(TypedDict, total=False):
    """Alan atlanabilir, ancak gönderilirse null olamaz."""

    company: Company
    position: Position
    country: Country
    date: ApplicationDate
    status: Status
    url: ApplicationUrl
    notes: Notes
    isDemo: StrictBool


class Application(ApplicationCreate):
    id: ApplicationId
