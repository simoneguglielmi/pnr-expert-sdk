import * as v from "valibot";
import { API_SUCCESS_VALUES } from "./config.js";

// Request Schema
export const PnrRequestSchema = v.object({
	pnr: v.pipe(v.string(), v.minLength(1, "PNR cannot be empty")),
});

// Airport Schema
export const AirportSchema = v.object({
	id: v.number(),
	airportName: v.string(),
	cityName: v.string(),
	countryName: v.string(),
	airportCode: v.pipe(
		v.string(),
		v.minLength(3, "Airport code must be 3 characters"),
		v.maxLength(3, "Airport code must be 3 characters"),
	),
	latitude: v.string(),
	longitude: v.string(),
	timezone: v.string(),
	type: v.string(),
	multi_terminal: v.nullable(v.string()),
});

// ISO 8601 datetime in the airport's local time, e.g. 2027-06-03T11:20:00.000+02:00
export const IsoTimestampSchema = v.pipe(
	v.string(),
	v.isoTimestamp("time must be an ISO 8601 timestamp"),
);

// Departure/Arrival Location Schema
export const LocationSchema = v.object({
	...AirportSchema.entries,
	time: IsoTimestampSchema,
	terminal: v.nullable(v.string()),
});

export const ArrivalLocationSchema = v.object({
	...LocationSchema.entries,
	dayOffset: v.number(),
});

// Aircraft Type Schema
export const AircraftTypeSchema = v.object({
	name: v.nullable(v.string()),
	code: v.nullable(v.string()),
});

// Distance Schema
export const DistanceSchema = v.object({
	miles: v.number(),
	km: v.number(),
});

// Flight Duration Schema
export const FlightDurationSchema = v.object({
	years: v.number(),
	months: v.number(),
	days: v.number(),
	hours: v.number(),
	minutes: v.number(),
});

// Transit Time Schema
export const TransitTimeSchema = v.object({
	hours: v.number(),
	minutes: v.number(),
});

// Booking Status Schema
export const StatusSchema = v.object({
	code: v.string(),
	name: v.string(),
});

// Operated By Schema
export const OperatedBySchema = v.object({
	airlineName: v.nullable(v.string()),
	iataCode: v.nullable(
		v.pipe(
			v.string(),
			v.minLength(2, "IATA code must be 2-3 characters"),
			v.maxLength(3, "IATA code must be 2-3 characters"),
		),
	),
	flightNo: v.nullable(v.string()),
});

// Flight Schema
export const FlightSchema = v.object({
	departingFrom: LocationSchema,
	arrivingAt: ArrivalLocationSchema,
	aircraftType: AircraftTypeSchema,
	distance: DistanceSchema,
	flightDuration: FlightDurationSchema,
	status: StatusSchema,
	operatedBy: OperatedBySchema,
	techStop: v.nullable(v.string()),
	airlineLocator: v.string(),
	carbonEmissions: v.number(),
	paxNo: v.number(),
	bookingClass: v.string(),
	flightNumber: v.string(),
	airlineLogo: v.string(),
	iataCode: v.pipe(
		v.string(),
		v.minLength(2, "IATA code must be 2-3 characters"),
		v.maxLength(3, "IATA code must be 2-3 characters"),
	),
	airlineName: v.string(),
	cabin: v.string(),
	transitTime: v.nullable(TransitTimeSchema),
});

// Seat Assignment Schema
export const SeatSchema = v.object({
	segment: v.string(),
	seat: v.string(),
});

// Passenger Schema
export const PassengerSchema = v.object({
	name: v.string(),
	type: v.string(),
	dob: v.nullable(v.string()),
	ticketNo: v.string(),
	seatNumbers: v.array(SeatSchema),
});

// API `success` string ("true", " Authorized "…) normalized to a boolean
export const SuccessFlagSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.transform((value) => API_SUCCESS_VALUES.has(value)),
);

// Success Response Schema
export const PnrResponseSchema = v.object({
	success: SuccessFlagSchema,
	data: v.object({
		flights: v.array(FlightSchema),
		passengers: v.array(PassengerSchema),
	}),
	remaining: v.number(),
});

// Error Response Schema
export const PnrErrorResponseSchema = v.object({
	error: v.string(),
});
