from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ScheduleInput(InputModel):
    name: str = Field(min_length=1, max_length=80)
    transactions_per_staff_hour: int = Field(default=20, ge=1, le=1000)


class StaffInput(InputModel):
    name: str = Field(min_length=1, max_length=80)
    max_hours: float = Field(ge=0, le=168, allow_inf_nan=False)


class ShiftInput(InputModel):
    name: str = Field(min_length=1, max_length=40)
    start_hour: int = Field(ge=0, le=23, strict=True)
    end_hour: int = Field(ge=1, le=24, strict=True)
    color: Literal["violet", "teal", "blue", "amber"] = "violet"

    @model_validator(mode="after")
    def ordered_hours(self):
        if self.end_hour <= self.start_hour:
            raise ValueError("A shift must end after it starts, within the same day.")
        return self


class AssignmentInput(InputModel):
    staff_id: str
    shift_id: str
    weekday: int = Field(ge=0, le=6, strict=True)


class ProposalInput(InputModel):
    proposal_id: str = Field(pattern=r"^[0-9a-f]{32}$")
